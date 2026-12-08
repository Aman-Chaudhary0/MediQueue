import React, { useEffect } from 'react'
import Navbar from '../../components/Navbar'
import HomeHeroSection from '../../components/common/HomeHeroSection'
import HomeHowWorks from '../../components/common/HomeHowWorks'
import HomeWhyChoose from '../../components/common/HomeWhyChoose'

const Home = () => {
    useEffect(() => {
        const sectionId = window.location.hash.slice(1)
        if (!sectionId) return

        requestAnimationFrame(() => {
            const section = document.getElementById(sectionId)
            if (!section) return
            const top = section.getBoundingClientRect().top + window.scrollY - 96
            window.scrollTo({ top, behavior: 'smooth' })
        })
    }, [])

    return (
        <div className='min-h-screen'>
            <Navbar />
            <main className='pb-12 sm:pb-16'>
                <HomeHeroSection />
                <HomeHowWorks />
                <HomeWhyChoose />
            </main>
        </div>
    )
}

export default Home
